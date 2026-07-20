package com.dxc.banking.payments;

import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class PaymentEventPublisher {

    private final RabbitTemplate rabbitTemplate;
    private final TopicExchange paymentsExchange;
    private final String createdRoutingKey;

    public PaymentEventPublisher(RabbitTemplate rabbitTemplate,
                                  TopicExchange paymentsExchange,
                                  @Value("${payments.routing-key.created}") String createdRoutingKey) {
        this.rabbitTemplate = rabbitTemplate;
        this.paymentsExchange = paymentsExchange;
        this.createdRoutingKey = createdRoutingKey;
    }

    public void publishPaymentCreated(Payment payment) {
        PaymentCreatedEvent event = new PaymentCreatedEvent(
                payment.getId(), payment.getFromAccountId(), payment.getToAccountId(), payment.getAmount());
        rabbitTemplate.convertAndSend(paymentsExchange.getName(), createdRoutingKey, event);
    }
}
